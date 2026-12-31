/**
 * Study plan across all subjects. Pure: same input, same plan, nothing is stored.
 * It hands out work items (topics, mock exams, repeats) and is worked out fresh from the real progress every time:
 * what is open gets planned, what is done disappears, so a missed day moves by itself. When time gets short it cuts down to the core.
 * What goes in follows the value for the exam; on which day follows what the topic needs in the head (kindOf in topics.js).
 * Contract: tasks/plan-dynamisch.md
 */
import { CORE, SPRINT, inForm, readOnly, kindOf, KNOW, knew } from './topics.js';
import { REST } from './counts.js';

export const BLOCK = 45;
/** A day may run over by this much. A block with its break takes PACE minutes. */
const OVER = 15, PACE = 55, DAY = 864e5;
/** What is about the day, not about the content: blocks at most / at least, first and last hour, a word on the day. */
const DAYS = {
  '12-31': { max: 3, end: 16, note: 'Ab 16 Uhr ist frei.' }, '01-01': { max: 3, from: 12, note: 'Ab mittags. Vorher ausschlafen.' },
  '01-02': { min: 5 }, '01-03': { end: 18, note: 'Um 18 Uhr ist Schluss. Tasche packen, früh schlafen.' }, '01-04': { max: 2, from: 15, light: true, note: 'Nach den Klausuren erst eine lange Pause. Danach nur leichter Merkstoff.' },
  '01-06': { max: 2, from: 14, note: 'Nach den Klausuren erst eine lange Pause.' }, '01-07': { end: 18, note: 'Um 18 Uhr ist Schluss.' }, '01-08': { max: 0 },
};
/** Best day for a mock exam, by exam date. Mathe has two: the last one is the first to be planned, it costs no other subject any time. */
const MOCK = { '2027-01-04': ['2027-01-02'], '2027-01-06': ['2027-01-05'], '2027-01-08': ['2027-01-07', '2026-12-29'] };
/** Wished time in days before the exam, and what a day outside of it costs: [first, last, too early, too late]. build: every day later costs. */
const WISH = { build: [99, 9, 0, 1.6], skill: [10, 4, 0.5, 2], idea: [8, 3, 1, 1.5], fact: [4, 1, 2, 0.5], page: [3, 1, 2.2, 0] }, HARD = { build: 0, skill: 0, idea: 1, fact: 2 };
/** Until this day every day holds something that has to grow, as long as any of it is open. */
const GROW = new Date(2026, 11, 30);
/** Days after the last contact until the next one, by number of contacts; none left: finished. An idea comes back shortly before the exam. */
const AGAIN = { build: [1, 3, 7], skill: [3], idea: [], fact: [1] };
/** The first whole day with this plan. Nothing before it counts as missed, nobody had seen it then. */
const FIRST = new Date(2026, 11, 27);

const day0 = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), gap = (a, b) => Math.round((b - a) / DAY);
const ruleOf = (d) => DAYS[`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] || {};
const five = (x) => Math.max(5, Math.round(x / 5) * 5), sum = (l, f) => l.reduce((a, x) => a + f(x), 0), num = (x) => Number(x) || 0;
const RANK = { A: 0, M: 1, B: 2, C: 3 }, FOLLOW = 15;

/** Minutes already spent: measured time per task, reading, solving together, quick questions and mock exams. */
export function minutesDone(st, before = Infinity) {
  const a = (st?.attempts || []).filter((x) => (x.t || 0) < before), cards = a.filter((x) => /^(card|drill):/.test(String(x.type))).length;
  const tasks = a.filter((x) => x.mode !== 'mock' && !/^(card|drill):/.test(String(x.type))).reduce((s, x) => s + (x.min || 6), 0); // the time of a mock exam is counted below
  const read = Object.values(st?.settings?.steps || {}).reduce((s, x) => s + (x.v < before ? 5 : 0) + (x.g < before ? 5 : 0), 0), quick = Object.entries(st?.q || {}).filter(([k, x]) => !k.startsWith('weg:') && !k.startsWith(KNOW) && (x.t || 0) < before).length / 3; // weg: is the fact behind questions that count already
  return Math.round(tasks + cards + read + quick) + (st?.mocks || []).filter((m) => (m.t || 0) < before).reduce((s, m) => s + Math.round((m.durationSec || 0) / 60), 0);
}

/** Number of a topic on the path of its subject, for the time before its name is known. */
export const numberOf = (s, id) => { const i = CORE[s].indexOf(id); return 1 + (i < 0 ? CORE[s].length + REST[s].indexOf(id) : i); };
export const keyOf = (x) => `${x.s}|${x.kind}|${x.id ?? x.n ?? ''}`;
const contacts = (y, t) => y.met.filter((m) => m < t);

/* ---------- what is known about a subject, with the time it happened ---------- */
function digest(s, st = {}) {
  const at = {}, met = {}, touch = (id, t) => { const d = +day0(t), m = (met[id] ||= new Map()); if (!(m.get(d) >= t)) m.set(d, t); }, set = (id, t) => { if (!(at[id] <= t)) at[id] = t; }, steps = st.settings?.steps || {};
  for (const [id, m] of Object.entries(st.mastery || {})) for (const w of m?.soloWins || []) if (w && inForm(id, w.seed)) { set(id, num(w.t)); touch(id, num(w.t)); }
  for (const a of st.attempts || []) { if (!a) continue; if (inForm(a.type, a.seed)) touch(a.type, num(a.t)); if (a.ok && a.mode !== 'diagnose' && a.mode !== 'help' && inForm(a.type, a.seed)) set(a.type, num(a.t)); }
  const topics = [...SPRINT[s.id].map((id) => [id, 'A']), ...CORE[s.id].filter((id) => !SPRINT[s.id].includes(id)).map((id) => [id, 'B']), ...REST[s.id].map((id) => [id, 'C'])].map(([id, level]) => {
    if (readOnly(s.id, id) && steps[id]?.v) set(id, num(steps[id].v));
    const known = knew(st, id); if (known) set(id, num(st.q[KNOW + id].t)); // marked as understood: done, and never planned again
    return { id, level, known, kind: kindOf(s.id, id), at: at[id] ?? Infinity, v: steps[id]?.v || Infinity, g: steps[id]?.g || Infinity, met: [...(met[id]?.values() || [])].sort((a, b) => a - b) }; // met: last time per day
  });
  for (const l of ['A', 'B', 'C']) { const own = topics.filter((x) => x.level === l); own.forEach((x, i) => { x.place = (own.length - i) / own.length; x.i = i; }); }
  return { s, st, topics, mocks: (st.mocks || []).filter((m) => m && num(m.max) >= s.points * 0.6).map((m) => num(m.t)).sort((a, b) => a - b), sheet: steps._sheet?.v || Infinity, brief: st.settings?.way === 'endspurt' };
}
const base = (s, level, short) => (s === 'mathe' ? (short ? 40 : { A: 60, B: 30, C: 25 }[level]) : short ? 25 : { A: 40, B: 30, C: 10 }[level]);
/** Own pace: real time against expected time of topics that were learned in one go. Known after four of them. */
function paceOf(cx, t) {
  const l = cx.flatMap((c) => c.topics.filter((x) => x.level !== 'C' && !x.known && x.at < t && x.v < x.at && x.at - x.v < 90 * 6e4).map((x) => [10 + (x.at - x.v) / 6e4, base(c.s.id, x.level, x.g > x.at)]));
  return l.length < 4 ? 1 : Math.min(1.5, Math.max(0.75, sum(l, (x) => x[0]) / sum(l, (x) => x[1])));
}
const isDone = (cx, x, t = Infinity) => { const c = cx.find((y) => y.s.id === x.s), of = (id) => c.topics.find((y) => y.id === id);
  return x.kind === 'topic' ? of(x.id).at < t : x.kind === 'mock' ? c.mocks.filter((m) => m < t).length >= x.n : x.kind === 'sheet' ? c.sheet < t : false; };

/* ---------- one plan: what goes in, then on which day ---------- */
/** t: progress before this moment counts. cap0: minutes left on the first day. skip: items that are taken care of already. */
function build(cx, per, t, start, opt = {}) {
  // first with every mock exam; only if that costs a core topic or puts new topics on the last days, the core goes first
  const quick = (mocksFirst) => make(mocksFirst, cx, per, t, start, { ...opt, quick: true }), all = quick(true); let first = !all.lost && all.tight !== 'cut' && all.late < 1, out = all;
  if (!first) { const core = quick(false); first = all.tight !== 'cut' && all.late <= core.late + 2; if (!first) out = core; }
  if (!opt.quick) out = make(first, cx, per, t, start, opt); if (opt.wish === false) return out;
  // a wish never costs a topic: if one got lost over it, first everything gets its place without wishes, then they only change places
  const lost = (p) => { const n = (l) => p.dropped.filter((x) => x.kind === 'topic' && x.level === l && !x.chosen).length; return n('A') * 100 + n('B'); };
  if (lost(out)) { const plain = (more) => build(cx, per, t, start, { ...opt, wish: false, ...more }), least = lost(plain({ quick: true })); if (least < lost(out)) { const swapped = plain({ then: true }); return lost(swapped) <= least ? swapped : plain(); } } return out;
}
function make(mocksFirst, cx, per, t, start, { cap0, skip = new Set(), wish = true, then = false, quick = false } = {}) {
  const live = cx.map((c) => ({ ...c, x: gap(start, new Date(c.s.date + 'T00:00')) })).filter((c) => c.x > 0), N = Math.max(0, ...live.map((c) => c.x)), pace = paceOf(cx, t), dropped = [];
  const exam = (i) => cx.some((c) => gap(start, new Date(c.s.date + 'T00:00')) === i), owns = Array.from({ length: N + 1 }, (_, i) => live.filter((c) => c.x - 1 === i)), own = (i) => owns[i] || [];
  const cap = Array.from({ length: N }, (_, i) => { if (!i && cap0 != null) return cap0; const r = ruleOf(plus(start, i)); if (r.light && !live.some((c) => c.x > i && c.s.id !== 'mathe')) return 0; return BLOCK * Math.max(r.min || 0, Math.min(per, r.max ?? (exam(i) ? 0 : per))); });
  const fixed = cap.map(() => []), slot = cap.map(() => []), used = (i) => sum(fixed[i], (x) => x.min) + sum(slot[i], (x) => x.min), rest = [], lights = Array.from({ length: N + 2 }, (_, i) => Boolean(ruleOf(plus(start, i - 1)).light)), light = (i) => lights[i + 1]; // from the day before on
  const has = (x) => skip.size > 0 && skip.has(keyOf(x)), minOf = (c, y, short) => { const m = base(c.s.id, y.level, short && y.level === 'A') * pace; return five(y.level === 'C' && !(y.v < t) ? m : m * (y.g < t ? 0.5 : y.v < t ? 0.75 : 1)); };

  // open topics, best first
  for (const c of live) {
    c.end = c.x - 2; c.all = c.topics.filter((y) => y.level === 'A'); c.got = c.all.filter((y) => y.at < t || has({ s: c.s.id, kind: 'topic', id: y.id })).length; c.half = Math.ceil(c.all.length / 2);
    c.open = c.topics.filter((y) => !(y.at < t) && !has({ s: c.s.id, kind: 'topic', id: y.id })).map((y) => ({ s: c.s.id, kind: 'topic', id: y.id, level: y.level, min: minOf(c, y, true), long: minOf(c, y, false), short: y.level === 'A', y, c, h: y.kind, end: c.end, ...(y.v < t || y.g < t ? { started: true } : {}), worth: (c.s.share * y.place) / minOf(c, y, true) }));
    c.need = c.mocks.filter((m) => m < t).length; c.last = c.x - 1;
  }
  const A = live.flatMap((c) => c.open.filter((x) => x.level === 'A')), best = (l) => l.sort((a, b) => b.worth - a.worth || a.y.i - b.y.i);
  const mockOf = (c, n, extra = 15) => ({ s: c.s.id, kind: 'mock', n, level: n === 1 ? 'M' : c.s.id === 'mathe' ? 'B' : 'C', min: c.s.minutes + extra, c });
  const wants = (c, n) => c.need < n && !has(mockOf(c, n)), dayOf = (c, k) => gap(start, new Date((MOCK[c.s.date]?.[k] || c.s.date) + 'T00:00'));
  // the last day before an exam belongs to that exam alone, the evening after an exam only takes light things
  const room = (i) => (own(i).length || light(i) ? 0 : Math.max(0, cap[i] - used(i)));
  let floor = -1; // up to this day not even the core fits
  /** Does every deadline still hold with these extra items? */
  const holds = (more) => {
    const due = new Array(N + 1).fill(0), small = new Array(N + 1).fill(0); let ok = true; const add = (x) => { if (x.end < 0) ok = false; else { due[x.end] += x.min; if (RANK[x.level] > 1) small[x.end] += x.min; } }; rest.forEach(add); if (more) add(more); if (!ok) return false;
    let free = 0, low = 0, all = 0, few = 0; for (let k = 0; k < N; k++) { const r = room(k); free += r; if (k > floor) low += r; all += due[k]; few += small[k]; if (due[k] && (all > free || (floor >= 0 && few > low))) return false; } return true;
  };
  const fine = (x) => holds(x);
  const errs = cap.map(() => 0), lateRoom = (i) => cap[i] - used(i) - 15 * errs[i];
  const duty = (i) => sum(own(i), (c) => BLOCK * (c.s.sheet ? 2 : 1) + (dayOf(c, 0) === i ? c.s.minutes : 0));
  const spare = (k) => { const mine = sum(fixed[k].filter((x) => x.c.last === k), (x) => x.min); return Math.max(duty(k), mine) + used(k) - mine; };
  /** Only if nothing else is possible: a core topic on a last day, of this exam or in time that is really left over there. */
  const late = (x) => { if (x.level !== 'A') return false; const i = lateRoom(x.c.last) >= x.min ? x.c.last : cap.findIndex((m, k) => k <= x.end && own(k).length && m - spare(k) >= x.min); if (i >= 0) fixed[i].push(x); return i >= 0; };
  /** Facts may also come on the evening after the exams of the 4th and, next to mock exam, page and mistakes, on the last day itself. */
  const least = (i) => sum(own(i), (c) => (dayOf(c, 0) === i && [1, 2].some((n) => (n === 1 || c.s.id === 'mathe') && wants(c, n)) ? c.s.minutes + 15 : 30)), allowed = (x, i) => x.h === 'fact' && x.c.s.id !== 'mathe' && i <= x.c.last && ((light(i) && i < x.c.last) || (i === x.c.last && (x.c.s.sheet || light(i - 1))));
  const free = (i) => (own(i).length ? cap[i] - Math.max(least(i) + sum(fixed[i].filter((x) => x.kind === 'sheet' || x.kind === 'topic'), (x) => x.min), sum(fixed[i], (x) => x.min)) - sum(slot[i], (x) => x.min) : light(i) ? cap[i] - used(i) : -1);
  const aside = (x) => { if (!wish || x.started) return false; const i = cap.findIndex((_, k) => allowed(x, k) && free(k) >= x.min); if (i >= 0) slot[i].push(x); return i >= 0; };
  const take = (l) => { for (const x of l) { if (aside(x)) continue; if (fine(x)) rest.push(x); else if (!late(x)) { dropped.push(x); if (x.level === 'A') floor = Math.max(floor, x.end); } } };
  const inPlan = (c, before = N) => c.got + [...rest, ...fixed.slice(0, before).flat(), ...slot.slice(0, before).flat()].filter((x) => x.c === c && x.level === 'A' && x.kind === 'topic').length;
  /** A mock exam on its best day, otherwise the next one that works. Half of the main topics come before it. */
  function mock(c, n, days) {
    for (const i of days) {
      if (i < 0 || i >= N || i > c.last || (own(i).length && i !== c.last) || light(i) || inPlan(c) < c.half) continue; const x = mockOf(c, n), alone = !fixed[i].some((y) => y.kind === 'mock');
      if (used(i) + x.min > cap[i] + (alone && cap[i] >= BLOCK * 2 ? OVER : 0)) continue;
      // facts that were put aside for later come before the exam is practised, if half of the core is missing otherwise
      const back = slot.slice(i).flat().filter((y) => y.c === c && y.level === 'A').sort((a, b) => a.y.i - b.y.i).slice(0, Math.max(0, c.half - inPlan(c, i))), were = back.map((y) => slot.findIndex((l) => l.includes(y))); if (inPlan(c, i) + back.length < c.half) continue; const undo = () => back.forEach((y, k) => { rest.splice(rest.indexOf(y), 1); slot[were[k]].push(y); }); back.forEach((y, k) => { slot[were[k]].splice(slot[were[k]].indexOf(y), 1); rest.push(y); });
      const first = rest.filter((y) => y.c === c && y.level === 'A').sort((a, b) => HARD[a.h] - HARD[b.h] || a.y.i - b.y.i).slice(0, Math.max(0, c.half - c.got - slot.slice(0, i).flat().filter((y) => y.c === c && y.level === 'A').length)), old = first.map((y) => y.end);
      fixed[i].push(x); first.forEach((y) => { y.end = Math.min(y.end, i - 1); }); if (first.every((y) => y.end >= 0) && holds()) return true;
      fixed[i].pop(); first.forEach((y, k) => { y.end = old[k]; }); undo();
    }
    return false;
  }
  const anyDay = (c) => { const w = dayOf(c, 0), l = []; for (let i = Math.min(c.last - 1, N - 1); i >= 2; i--) l.push(i); return [w, ...(w >= 0 && w === c.last ? l : [])]; };

  // 1. the sheet you may bring, the base of every subject, the first half of the core
  for (const c of live.filter((y) => y.s.sheet && !(y.sheet < t) && !has({ s: y.s.id, kind: 'sheet' }))) { const x = { s: c.s.id, kind: 'sheet', level: 'A', min: BLOCK, c }, i = [c.last, c.last - 1, c.last - 2].find((k, j) => k >= 0 && cap[k] >= (j ? BLOCK * 2 : BLOCK + 15 * own(c.last).length)) ?? (cap[c.last] >= BLOCK ? c.last : -1); if (i >= 0) fixed[i].push(x); }
  take(A.filter((x) => x.y.i < 3).sort((a, b) => a.y.i - b.y.i || b.worth - a.worth));
  for (let i = 0; i < N; i++) errs[i] = own(i).filter((c) => inPlan(c) && dayOf(c, 0) !== i).length;
  take(best(A.filter((x) => x.y.i >= 3 && x.y.i < 5)));
  // 2. one mock exam per exam day stays, then the rest of the core, then the other mock exams
  const lost = [], firsts = live.filter((c) => wants(c, 1) || (c.s.id === 'mathe' && wants(c, 2))).map((c) => [c, wants(c, 1) ? 1 : 2]), lead = new Set();
  for (const [c, n] of firsts.slice().sort((a, b) => b[0].got / b[0].all.length - a[0].got / a[0].all.length)) if (!lead.has(c.s.date) && mock(c, n, anyDay(c))) { lead.add(c.s.date); c.has = n; }
  const others = () => { for (const [c, n] of firsts) if (!c.has) { if (mock(c, n, anyDay(c))) c.has = n; else lost.push(mockOf(c, n)); } }, tail = () => take(best(A.filter((x) => x.y.i >= 5)));
  if (mocksFirst) { others(); tail(); } else { tail(); others(); }
  // 3. a new task for what has to grow, after 1, 3 and 7 days: core topics one by one
  const next = [], hold = cap.map(() => 0), turns = cap.map((_, i) => i).filter((i) => i && !own(i).length && !light(i) && cap[i]); let turn = 0;
  const follow = (round) => { for (const y of live.flatMap((c) => c.all.filter((z) => z.kind === 'build' && !z.known && !c.brief).map((z) => ({ c, z, x: [...rest, ...fixed.flat()].find((v) => v.y === z) }))).sort((a, b) => a.z.i - b.z.i)) {
    const met = contacts(y.z, t), known = y.z.at < t, k = Math.max(1, known ? met.length : 0), n = k + round - 1, today = skip.has(`${y.c.s.id}|again|${y.z.id}`); if ((!y.x && !known) || n > 3 || (today && round < 2)) continue;
    const from = !known ? null : round < 2 ? Math.max(0, gap(start, day0(met.at(-1) || y.z.at)) + AGAIN.build[n - 1]) : today ? AGAIN.build[n - 1] : null, g = { s: y.c.s.id, kind: 'again', id: y.z.id, n, level: 'M', min: FOLLOW, c: y.c, y: y.z, h: 'build', end: y.c.end, from }; if (from > g.end) continue;
    const days = turns.filter((i) => i <= g.end && i >= (g.from ?? 1) && room(i) >= FOLLOW); if (!days.length) continue; const i = days[turn++ % days.length]; fixed[i].push(g); if (holds()) { fixed[i].pop(); hold[i] += FOLLOW; fixed[i].push({ kind: 'hold', min: FOLLOW }); next.push(g); } else fixed[i].pop();
  } };
  if (floor < 0) follow(1);
  // the other kinds in bundles: skills once more after 2 to 4 days, ideas shortly before the exam, facts the next day; the page is the repeat of BWL facts
  const dues = live.flatMap((c) => c.topics.filter((y) => y.at < t && !y.known && y.level !== 'C' && !(y.kind === 'build' && y.level === 'A') && !(c.s.sheet && y.kind === 'fact')).map((y) => { const m = contacts(y, t), k = Math.max(1, m.length), last = gap(start, day0(m.at(-1) || y.at)), days = AGAIN[y.kind][k - 1]; return { c, y, i: y.kind === 'idea' ? (last >= c.x - 3 ? Infinity : c.x - 3) : days ? Math.max(0, last + days) : Infinity }; })).filter((d) => d.i <= d.c.end || (d.i <= d.c.last && light(d.c.last - 1))).sort((a, b) => RANK[a.y.level] - RANK[b.y.level] || a.y.i - b.y.i), again = new Set();
  for (let i = 0; i < N; i++) {
    if (own(i).length || !cap[i]) continue; let n = 0; const wait = live.filter((c) => i <= c.last - 1 && (!light(i) || c.s.id !== 'mathe')).map((c) => [c, dues.filter((d) => d.c === c && d.i <= i && !again.has(d))]).filter(([c, l]) => (l.length > 2 || (l.length > 1 && (c.end === i || light(i)))) && !(!i && skip.has(`${c.s.id}|repeat|`))).sort((a, b) => b[1].length - a[1].length).slice(0, 2); // in proper bundles, two subjects a day
    for (const [c, l] of wait) { const now = l.slice(0, 5 - n), x = { s: c.s.id, kind: 'repeat', level: now[0]?.y.level, min: five(now.length * 6), ids: now.map((d) => d.y.id), c }; if (now.length < 2 || used(i) + x.min > cap[i]) continue; fixed[i].push(x); if (holds()) { n += now.length; now.forEach((d) => again.add(d)); } else fixed[i].pop(); }
  }
  // 4. more time per mock exam and per topic, then everything outside the core
  if (floor < 0) for (const x of fixed.flat().filter((y) => y.kind === 'mock')) { const i = fixed.findIndex((l) => l.includes(x)); x.min += 15; if (used(i) > cap[i] || !holds()) x.min -= 15; }
  for (const x of best(rest.filter((y) => y.level === 'A' && !y.c.brief && y.end > floor))) { const m = x.min; x.min = x.long; x.short = false; if (!holds()) { x.min = m; x.short = true; } }
  for (const [i, l] of slot.entries()) for (const x of l) if (x.level === 'A' && !x.c.brief) { if (floor < 0 && free(i) >= x.long - x.min) { x.min = x.long; x.short = false; } else x.enough = true; } // facts late: one page and an exam task are enough
  if (floor < 0) follow(2);
  const small = live.flatMap((c) => c.open.filter((x) => x.level !== 'A')); for (const x of small.filter((y) => y.c.brief)) dropped.push({ ...x, chosen: true });
  const two = live.find((c) => c.s.id === 'mathe' && c.has === 1 && wants(c, 2) && !c.brief), extra = two ? [{ level: 'B', worth: two.s.share / 120, second: two, y: { i: 0 } }] : [];
  for (const x of [...best([...small.filter((y) => y.level === 'B' && !y.c.brief), ...extra]), ...best(small.filter((y) => y.level === 'C' && !y.c.brief))]) if (x.second) { const c = x.second, w = Math.max(0, dayOf(c, 1)); if (!mock(c, 2, Array.from({ length: Math.max(0, c.last - w - 1) }, (_, k) => w + k))) lost.push(mockOf(c, 2)); } else take([x]);
  if (!dropped.length) for (const c of live) if (c.s.id !== 'mathe' && c.need + (c.has ? 1 : 0) === 1 && wants(c, 2)) mock(c, 2, anyDay(c).slice().reverse().filter((i) => !fixed[i]?.some((y) => y.kind === 'mock')));

  for (const c of live) { const l = fixed.flat().filter((x) => x.kind === 'mock' && x.c === c); if (l.length > 1) l.forEach((x, k) => { x.n = c.need + k + 1; }); } // the earlier one counts first

  // on which day: every item where it costs least, then changing places as long as that helps
  for (const l of fixed) for (let k = l.length - 1; k >= 0; k--) if (l[k].kind === 'hold') l.splice(k, 1);
  const days = cap.map((_, i) => ({ items: fixed[i] })), load = (i) => sum(days[i].items, (x) => x.min), kinds = (i) => new Set(days[i].items.map((y) => y.s)).size, order = (a, b) => Boolean(b.started) - Boolean(a.started) || RANK[a.level] - RANK[b.level] || a.y.i - b.y.i;
  const pool = [...rest, ...slot.flat()], grow = pool.some((x) => x.h === 'build') || next.length > 0 ? gap(start, GROW) : -1, grows = (i) => i <= grow, topic = (x) => x.kind === 'topic';
  /** Time of a topic: how far outside of its wished days, in the measure of its kind. The more valuable, the smaller the price for early. */
  const price = (x, i) => { if (x.started) return i * 8; if (!wish) return i * 0.1; const [a, z, soon, late] = WISH[x.c.s.sheet && x.h === 'fact' ? 'page' : x.h], d = x.c.x - i; return (x.h === 'build' ? i * late * (1 + 0.3 * x.y.place) : (d > a ? (d - a) * soon * (1.15 - 0.3 * x.y.place) : d < z ? (z - d) * late : 0) + i * 0.05); };
  /** May this topic be on this day at all? */
  const may = (x, i) => cap[i] > 0 && !next.some((g) => g.day <= i && g.y === x.y) && (own(i).length || light(i) ? wish && x.kind === 'topic' && allowed(x, i) : i <= x.end && !(RANK[x.level] > 1 && i <= floor)), limit = (i) => (own(i).length ? cap[i] - Math.max(0, least(i) + sum(days[i].items.filter((x) => x.kind === 'sheet'), (x) => x.min) - sum(days[i].items.filter((x) => !topic(x) || x.h !== 'fact'), (x) => x.min)) : cap[i] + (light(i) ? 0 : OVER));
  /** A day as a mix: few subjects in proper pieces, none over half of it, not only learning by heart, something that grows. */
  const choice = cap.map((_, i) => new Set(pool.filter((x) => may(x, i)).map((x) => x.s)).size > 1);
  function mix(i, items) {
    const by = {}, l = items.filter(topic), full = cap[i], n = full >= 300 ? 4 : full >= 135 ? 3 : 2; let m = 0, p = 0, facts = 0; for (const x of items) { m += x.min; if (x.kind !== 'repeat' || x.min > 15) by[x.s] = (by[x.s] || 0) + x.min; } const s = Object.values(by); for (const x of l) if (x.h === 'fact') facts++;
    if (s.length > n) p += 5 * (s.length - n); if (s.length > 1 || (full > 90 && choice[i])) for (const v of s) { if (v > full / 2 + OVER) p += (v - full / 2 - OVER) / 8 + 1; if (v <= 25 && s.length > 2) p += 0.8; }
    if (wish && l.length > 2 && facts === l.length && !own(i).length && !light(i)) p += 4; if (wish && grows(i) && !items.some((x) => x.h === 'build')) p += 14; if (m > full) p += (m - full) / 6; if (full && m < full / 2) p += 3 - (6 * m) / full; return p;
  }
  const fits = (i, out, x) => load(i) - (out?.min || 0) + x.min <= limit(i);
  const early = (x, i) => !x.started && days.slice(i + 1).some((d, k) => !own(i + 1 + k).length && !light(i + 1 + k) && d.items.some((y) => y.c === x.c && topic(y) && !y.started && y.h === x.h && RANK[y.level] < RANK[x.level])); // something more important of this subject and kind comes later
  const first = days.map((_, i) => i), put = (x) => { let at = -1, low = Infinity; for (const i of first) { if (!may(x, i) || !fits(i, null, x) || (RANK[x.level] > 1 && early(x, i))) continue; const l = days[i].items, p = price(x, i) + mix(i, [...l, x]) - mix(i, l); if (p < low) { low = p; at = i; } } if (at >= 0) days[at].items.push(x); return at >= 0; };
  const place = (x) => { if (put(x)) return true; // make room: something that may also come later moves on
    for (const i of first) { if (!may(x, i)) continue; for (const z of days[i].items.filter((y) => pool.includes(y))) for (let j = N - 1; j >= 0; j--) if (j !== i && may(z, j) && fits(i, z, x) && fits(j, null, z)) { days[i].items.splice(days[i].items.indexOf(z), 1, x); days[j].items.push(z); return true; } } return false; };
  const turnOf = { build: 0, skill: 1, idea: 2, fact: 3 }, left = [];
  for (const x of pool.sort((a, b) => (RANK[a.level] > 2) - (RANK[b.level] > 2) || Boolean(b.started) - Boolean(a.started) || turnOf[a.h] - turnOf[b.h] || RANK[a.level] - RANK[b.level] || a.y.i - b.y.i)) if (!place(x)) left.push(x);
  // follow-up tasks: the first the day after, the next ones two and four days later, where there is room
  const dayOfTopic = (y) => days.findIndex((d) => d.items.some((x) => x.y === y && x.kind === 'topic'));
  const followUp = () => { for (const g of next.sort((a, b) => a.n - b.n || a.y.i - b.y.i)) { if (g.day != null) continue;
    const prev = next.find((z) => z.y === g.y && z.n === g.n - 1), was = prev ? prev.day : dayOfTopic(g.y), want = g.from ?? (was ?? -1) + AGAIN.build[g.n - 1], from = Math.max(g.from ?? 0, (was ?? -1) + 1); if (g.from == null && (was == null || was < 0)) continue;
    let at = -1, low = Infinity; for (let i = from; i <= g.end; i++) { if (!cap[i] || own(i).length || light(i) || load(i) + g.min > cap[i] + (wish && grows(i) && !days[i].items.some((x) => x.h === 'build') ? OVER : 5) || days[i].items.some((x) => x.y === g.y)) continue; const p = Math.abs(i - want) + (mix(i, [...days[i].items, g]) - mix(i, days[i].items)) * 0.5; if (p < low) { low = p; at = i; } } if (at >= 0) { days[at].items.push(g); g.day = at; } } };
  /** Changing places. Costs are only worked out again for the two days that change. */
  function settle() {
    const mine = (i) => days[i].items.filter((x) => topic(x) && pool.includes(x) && RANK[x.level] < 3);
    for (let round = 0, go = true; go && round < 4; round++) { go = false;
      for (let i = 0; i < N; i++) for (const x of mine(i)) { if (!days[i].items.includes(x)) continue; let best = -0.05, act = null; const li = days[i].items, off = li.filter((y) => y !== x), pi = mix(i, li), px = price(x, i), gone = mix(i, off);
        for (let j = 0; j < N; j++) { if (j === i || !may(x, j)) continue; const lj = days[j].items, pj = mix(j, lj), to = price(x, j) - px; if (to - pi - pj - 12 >= best) continue; // no gain possible
          if (to + gone - pi - pj < best && fits(j, null, x)) { const p = to + gone - pi + mix(j, [...lj, x]) - pj; if (p < best) { best = p; act = [j, null]; } }
          for (const z of lj) { if (!topic(z) || !z.c || RANK[z.level] > 2 || z.s === x.s && z.h === x.h || !may(z, i) || !fits(j, z, x) || !fits(i, x, z)) continue; const time = to + price(z, i) - price(z, j); if (time - pi - pj >= best) continue; const p = time + mix(i, [...off, z]) - pi + mix(j, [...lj.filter((y) => y !== z), x]) - pj; if (p < best) { best = p; act = [j, z]; } } }
        if (act) { const [j, z] = act; li.splice(li.indexOf(x), 1); if (z) { days[j].items.splice(days[j].items.indexOf(z), 1); li.push(z); } days[j].items.push(x); go = true; } } }
  }
  followUp(); if (then) wish = true; if (wish && !quick) settle();
  // whole items do not always fit into the gaps: shorten, push out something less important, and only then leave out
  for (const x of left.sort((a, b) => RANK[a.level] - RANK[b.level] || b.worth - a.worth)) {
    let i = place(x) ? -2 : -1; if (i === -1 && x.level === 'A' && !x.short) { x.short = true; x.min = five(minOf(x.c, x.y, true)); if (place(x)) i = -2; }
    if (i === -1 && x.level === 'A') { const cut = []; for (const y of pool.filter((z) => z.level === 'A' && !z.short && !z.c.brief && z !== x).sort((a, b) => a.worth - b.worth)) { cut.push([y, y.min]); y.short = true; y.min = five(minOf(y.c, y.y, true)); if (place(x)) { i = -2; break; } } if (i === -1) for (const [y, m] of cut) { y.short = false; y.min = m; } } // others in short form make room
    if (i === -1 && x.level === 'A') for (let k = 0; k <= x.end && i === -1; k++) { if (own(k).length || light(k) || !cap[k]) continue; const low = days[k].items.filter((y) => y.kind === 'repeat' || (topic(y) && RANK[y.level] > 1)).sort((a, b) => (a.kind === 'repeat') - (b.kind === 'repeat') || RANK[b.level] - RANK[a.level] || a.worth - b.worth); if (load(k) - sum(low, (y) => y.min) + x.min > cap[k] + OVER) continue; while (load(k) + x.min > cap[k] + OVER) { const y = low.shift(); days[k].items.splice(days[k].items.indexOf(y), 1); if (topic(y)) dropped.push(y); } i = k; }
    if (i === -1 && x.level === 'A' && load(x.c.last) + x.min + 15 * errs[x.c.last] <= cap[x.c.last]) i = x.c.last;
    if (i >= 0) days[i].items.push(x); else if (i === -1) { dropped.push(x); if (x.level === 'A') floor = Math.max(floor, x.end); }
  }
  followUp();
  // a gap that is left: the most important of what was left out
  for (const x of dropped.filter((y) => !y.chosen && y.y).sort((a, b) => RANK[a.level] - RANK[b.level] || b.worth - a.worth)) {
    let at = -1; for (let i = Math.max(0, x.level === 'A' ? 0 : floor + 1); i <= x.end && at < 0; i++) if (cap[i] && !own(i).length && !light(i) && load(i) + x.min <= cap[i] + (x.level === 'A' ? OVER : 0) && (x.min > 20 || days[i].items.some((y) => y.c === x.c)) && !early(x, i)) at = i;
    if (at < 0 && x.level === 'A' && cap[x.c.last] && load(x.c.last) + x.min + 15 * errs[x.c.last] <= cap[x.c.last]) at = x.c.last;
    if (at >= 0) { days[at].items.push(x); dropped.splice(dropped.indexOf(x), 1); }
  }
  // of the same kind the best topics first, also after moving things around
  for (const c of live) {
    const groups = {}; days.forEach((d, i) => { if (!own(i).length && !light(i)) for (const x of d.items) if (x.c === c && topic(x) && !x.started) (groups[x.h] ||= []).push([d, d.items.indexOf(x), x, i]); });
    for (const l of Object.values(groups)) for (const g of l) for (const o of l) { const a = g[2], b = o[2]; if (l.indexOf(g) >= l.indexOf(o) || order(a, b) <= 0) continue; const same = a.level === b.level && a.long === b.long; if (!same && a.min !== b.min && (load(g[3]) - a.min + b.min > cap[g[3]] + OVER || load(o[3]) - b.min + a.min > cap[o[3]] + OVER)) continue; if (same && a.min !== b.min) { [a.min, b.min] = [b.min, a.min]; [a.short, b.short] = [b.short, a.short]; } g[0].items[g[1]] = b; o[0].items[o[1]] = a; g[2] = b; o[2] = a; }
  }
  for (const d of days) for (const x of d.items.filter((y) => topic(y) && RANK[y.level] > 2)) { if (!early(x, days.indexOf(d))) continue; d.items.splice(d.items.indexOf(x), 1); if (!put(x)) dropped.push(x); }
  // the evening before: own mistakes, in the time that is left
  for (let i = 0; i < N; i++) {
    let l = own(i).filter((c) => !has({ s: c.s.id, kind: 'errors' }) && (c.topics.some((y) => y.at < t && y.level !== 'C') || days.slice(0, i + 1).some((d) => d.items.some((x) => x.c === c && x.kind !== 'sheet')))); const free = cap[i] - load(i), wrote = (c) => days[i].items.some((x) => x.kind === 'mock' && x.c === c);
    if (Math.floor(free / Math.max(1, l.length)) < 15) l = l.filter((c) => !wrote(c)); while (l.length && free / l.length < 15) l.pop();
    for (const c of l) {
      const min = Math.min(BLOCK, Math.floor(free / l.length / 5) * 5), known = c.s.sheet ? [] : [...c.topics.filter((y) => y.at < t), ...days.slice(0, i).flatMap((d) => d.items.filter((x) => x.c === c && topic(x)).map((x) => x.y))].filter((y) => y.kind === 'fact' && y.level !== 'C').sort((a, b) => RANK[a.level] - RANK[b.level] || a.i - b.i).slice(0, 5), part = known.length < 2 ? 0 : min >= 30 ? 15 : wrote(c) ? min : 0; // facts once more
      if (part) days[i].items.push({ s: c.s.id, kind: 'repeat', level: 'A', min: part, ids: [...new Set(known.map((y) => y.id))], c }); if (min - part >= 15) days[i].items.push({ s: c.s.id, kind: 'errors', level: 'A', min: min - part, c });
    }
  }
  // inside a day: mock exams, what is started, the hard things, then understanding, then learning by heart
  const group = (x) => (x.kind === 'mock' ? 0 : x.started ? 1 : topic(x) ? 2 + HARD[x.h] : x.kind === 'again' ? 2 : { repeat: 5, sheet: 6, errors: 7 }[x.kind]);
  for (const [i, d] of days.entries()) { const m = {}; for (const x of d.items) m[x.s] = (m[x.s] || 0) + x.min; d.items.sort((a, b) => group(a) - group(b) || (a.s === b.s ? (a.kind === 'again') - (b.kind === 'again') || (topic(a) && topic(b) ? order(a, b) : 0) : (own(i).length ? 0 : m[b.s] - m[a.s]) || a.c.x - b.c.x || (a.s < b.s ? -1 : 1))); }
  const out = [...dropped, ...lost], shown = days.flatMap((d) => d.items);
  return { lost: lost.length, late: days.reduce((s, d, i) => s + (own(i).length ? d.items.filter((x) => x.kind === 'topic' && !(wish && allowed(x, i))).length : 0), 0), cap, days: days.map((d) => d.items.map(clean)), dropped: out.map(({ s, kind, id, n, level, min, chosen }) => ({ s, kind, ...(id ? { id } : { n }), level, min, ...(chosen ? { chosen } : {}) })),
    tight: dropped.some((x) => x.level === 'A') ? 'cut' : shown.some((x) => x.short && !x.enough && !x.c.brief) ? 'short' : out.some((x) => !x.chosen) ? 'core' : 'ok' };
}
const clean = ({ s, kind, id, n, min, level, short, started, ids, h }) => ({ s, kind, ...(h ? { memory: h } : {}), ...(id ? { id } : {}), ...(n ? { n } : {}), ...(ids ? { ids } : {}), min, level, ...(short ? { short } : {}), ...(started ? { started } : {}) });

/** Blocks that still fit into today, breaks included. */
function blocksLeft(now) { const r = ruleOf(new Date(now)), at = (h) => { const d = new Date(now); d.setHours(h, 0, 0, 0); return +d; }; return Math.max(0, Math.floor((at(r.end || 22) - Math.max(now, r.from ? at(r.from) : 0)) / 6e4 / PACE)); }
function noteOf(date, items, exams) {
  const m = items.filter((x) => x.kind === 'mock').length, r = ruleOf(date), t = [];
  if (m > 1) t.push(exams.length ? 'Beide Probeklausuren direkt hintereinander, wie in der echten Klausur.' : 'Generalprobe: jede Probeklausur mit Uhr auf Papier, dazwischen eine Pause.');
  if (r.note && (items.length || r.max === 0)) t.push(r.note); return t.join(' ');
}

/**
 * The whole plan. was: blocks per day that were set yesterday, for an honest „was blieb offen“. wish: false leaves out the wished times, only for the test.
 * @returns {{days: {date: Date, exams: string[], note: string, limit: number, items: object[], blocks: {id: string, n: number, min: number}[]}[], dropped: object[], tight: string, more: {blocks: number, topics: number}|null, missed: object[]}}
 */
export function plan(subjects, states, perDay = 4, now = Date.now(), was = perDay, { wish = true } = {}) {
  const start = day0(now), mid = +start, live = subjects.filter((s) => !s.ext && CORE[s.id]), last = Math.max(-1, ...live.map((s) => gap(start, new Date(s.date + 'T00:00'))));
  if (last < 0) return { days: [], dropped: [], tight: 'ok', more: null, missed: [] };
  const cx = live.map((s) => digest(s, states[s.id] || undefined)), end = mid + DAY, of = (s) => cx.find((c) => c.s.id === s);
  // today is fixed at midnight, then only ticked off; what no longer fits into today moves on at once
  const worked = (s) => { const st = of(s).st; return minutesDone(st) - minutesDone(st, mid) - sum((st.mocks || []).filter((m) => m.t >= mid), (m) => Math.round((m.durationSec || 0) / 60)); };
  const met = (s, id) => of(s).topics.find((y) => y.id === id).met.some((m) => m >= mid), done = (x) => (x.kind === 'repeat' ? x.ids.every((id) => met(x.s, id)) : x.kind === 'errors' ? worked(x.s) >= x.min * 0.6 : x.kind === 'again' ? met(x.s, x.id) : isDone(cx, x));
  const first = build(cx, perDay, mid, start, { wish }).days[0] || [], today = first.map((x) => ({ ...x, done: done(x) })), time = Math.min(blocksLeft(now), Math.max(perDay, ruleOf(start).min || 0)) * BLOCK;
  let sumUp = 0, keep = today.filter((x) => x.done || (time && sumUp + x.min <= time + OVER && (sumUp += x.min)));
  if (time && today.some((x) => !x.done) && keep.every((x) => x.done)) { const taken = new Set(keep.map(keyOf)); keep = [...keep, ...(build(cx, perDay, Infinity, start, { cap0: time, skip: taken, wish }).days[0] || []).filter((x) => !taken.has(keyOf(x))).map((x) => ({ ...x, done: false }))]; }
  const have = new Set(keep.map(keyOf)), more1 = cx.flatMap((c) => [...c.topics.filter((y) => y.at >= mid && y.at < end).map((y) => ({ s: c.s.id, kind: 'topic', id: y.id, min: five(base(c.s.id, y.level)), level: y.level, memory: y.kind })), ...c.mocks.map((m, i) => ({ s: c.s.id, kind: 'mock', n: i + 1, min: c.s.minutes, level: 'M', m })).filter((x) => x.m >= mid && x.m < end).map(({ m, ...x }) => x)]).filter((x) => !have.has(keyOf(x))).map((x) => ({ ...x, done: true, extra: true }));
  const ahead = (per, cap0, quick) => build(cx, per, Infinity, start, { cap0, skip: have, wish, quick }), rest = ahead(perDay, 0), days = [];
  for (let i = 0; i <= last; i++) {
    const date = plus(start, i), exams = live.filter((s) => gap(start, new Date(s.date + 'T00:00')) === i).map((s) => s.id), items = i ? rest.days[i] || [] : [...keep, ...more1], by = {};
    for (const x of items) if (!x.extra) by[x.s] = (by[x.s] || 0) + x.min;
    const lastDay = live.filter((s) => gap(start, new Date(s.date + 'T00:00')) === i + 1).map((s) => s.id);
    days.push({ date, exams, note: noteOf(date, items, lastDay), limit: (i ? rest.cap[i] || 0 : BLOCK * Math.max(ruleOf(date).min || 0, Math.min(perDay, ruleOf(date).max ?? (exams.length ? 0 : perDay)))) / BLOCK, items, blocks: Object.entries(by).map(([id, min]) => ({ id, min, n: Math.max(0.5, Math.round((min / BLOCK) * 2) / 2) })) });
  }
  // one more block a day: how many topics would that bring back?
  const lost = (l) => l.filter((x) => x.kind === 'topic' && !x.chosen).length, gain = perDay < 8 && lost(rest.dropped) ? lost(rest.dropped) - lost(ahead(perDay + 1, blocksLeft(now) * BLOCK > time ? BLOCK : 0, true).dropped) : 0;
  return { days, dropped: rest.dropped, tight: rest.tight, more: gain > 0 ? { blocks: 1, topics: gain } : null, missed: missedOf(cx, was, start) };
}
/** Topics and mock exams of the last day with a plan that are still open. Other work of that day makes up for them. */
function missedOf(cx, per, start) {
  for (let j = 1; j <= 3; j++) {
    const d = plus(start, -j); if (d < FIRST) return []; const items = (build(cx, per, +d, d).days[0] || []).filter((x) => x.kind === 'topic' || x.kind === 'mock'); if (!items.length) continue;
    const keys = new Set(items.map(keyOf)), to = +plus(d, 1); let other = sum(cx.flatMap((c) => c.topics.filter((y) => y.at >= +d && y.at < to && !keys.has(`${c.s.id}|topic|${y.id}`)).map((y) => base(c.s.id, y.level))), (x) => x);
    const open = items.filter((x) => !isDone(cx, x) && new Date(cx.find((c) => c.s.id === x.s).s.date + 'T00:00') > start); while (open.length && other >= open.at(-1).min) other -= open.pop().min;
    return open.map(({ s, kind, id, n }) => ({ s, kind, ...(id ? { id } : { n }), ago: j }));
  }
  return [];
}

/** Where a tap on an item leads, inside its subject. */
export function routeOf(x, st) {
  const to = (id, step) => `train/${encodeURIComponent(id)}/${step}`, s = st?.settings?.steps || {};
  if (x.kind === 'topic') return to(x.id, x.short ? 'kern' : readOnly(x.s, x.id) || !s[x.id]?.v ? 'verstehen' : s[x.id]?.g ? 'solo' : 'gefuehrt');
  if (x.kind === 'again') return to(x.id, 'solo'); if (x.kind === 'mock') return 'mock/next'; if (x.kind === 'sheet') return 'sheet';
  if (x.kind === 'repeat') { const due = (id) => st?.mastery?.[id]?.nextDue || 0; return to(x.ids.slice().sort((a, b) => due(a) - due(b))[0], 'solo'); }
  // own mistakes: the topic that lost the most in the last mock exam, else the one with the most open mistakes
  const by = Object.entries((st?.mocks || []).at(-1)?.byType || {}).map(([id, b]) => [id, b.max - b.got]).filter(([id, l]) => l > 0.4 && !(st.attempts || []).some((a) => a.type === id && a.ok && a.mode !== 'mock' && a.t > st.mocks.at(-1).t)), miss = Object.entries(st?.miss || {}).filter(([id, n]) => n > 0 && [...CORE[x.s], ...REST[x.s]].includes(id)), pick = (by.length ? by : miss).sort((a, b) => b[1] - a[1])[0];
  return pick ? to(pick[0], 'solo') : 'mixed';
}

/**
 * Study plan across all subjects. Pure: same input, same plan, nothing is stored.
 * It hands out work items (topics, mock exams, repeats) and is worked out fresh from the real progress every time:
 * what is open gets planned, what is done disappears, so a missed day moves by itself. When time gets short it cuts down to the core.
 * Contract: tasks/plan-dynamisch.md
 */
import { CORE, SPRINT, inForm, readOnly } from './topics.js';
import { REST } from './counts.js';
import { masteryProgress } from './schedule.js';

export const BLOCK = 45;
/** A day may run over by this much. A block with its break takes PACE minutes. */
const OVER = 15, PACE = 55, DAY = 864e5;
/** What is about the day, not about the content: blocks at most / at least, first and last hour, a word on the day. */
const DAYS = {
  '12-31': { max: 3, end: 16, note: 'Ab 16 Uhr ist frei.' }, '01-01': { max: 3, from: 12, note: 'Ab mittags. Vorher ausschlafen.' },
  '01-02': { min: 5 }, '01-03': { end: 18, note: 'Um 18 Uhr ist Schluss. Tasche packen, früh schlafen.' }, '01-04': { max: 0, note: 'Heute nur die Klausuren. Danach ist frei.' },
  '01-06': { max: 2, from: 14, note: 'Nach den Klausuren erst eine lange Pause.' }, '01-07': { end: 18, note: 'Um 18 Uhr ist Schluss.' }, '01-08': { max: 0 },
};
/** Best day for a mock exam, by exam date. Mathe has two: the last one is the first to be planned, it costs no other subject any time. */
const MOCK = { '2027-01-04': ['2027-01-02'], '2027-01-06': ['2027-01-05'], '2027-01-08': ['2027-01-07', '2026-12-29'] };
/** The first whole day with this plan. Nothing before it counts as missed, nobody had seen it then. */
const FIRST = new Date(2026, 11, 27);

const day0 = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), gap = (a, b) => Math.round((b - a) / DAY);
const ruleOf = (d) => DAYS[`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] || {};
const five = (x) => Math.max(5, Math.round(x / 5) * 5), sum = (l, f) => l.reduce((a, x) => a + f(x), 0), num = (x) => Number(x) || 0;
const RANK = { A: 0, M: 1, B: 2, C: 3 };

/** Minutes already spent: measured time per task, reading, solving together, quick questions and mock exams. */
export function minutesDone(st, before = Infinity) {
  const a = (st?.attempts || []).filter((x) => (x.t || 0) < before), cards = a.filter((x) => /^(card|drill):/.test(String(x.type))).length;
  const tasks = a.filter((x) => x.mode !== 'mock' && !/^(card|drill):/.test(String(x.type))).reduce((s, x) => s + (x.min || 6), 0); // the time of a mock exam is counted below
  const read = Object.values(st?.settings?.steps || {}).reduce((s, x) => s + (x.v < before ? 5 : 0) + (x.g < before ? 5 : 0), 0), quick = Object.entries(st?.q || {}).filter(([k, x]) => !k.startsWith('weg:') && (x.t || 0) < before).length / 3; // weg: is the fact behind questions that count already
  return Math.round(tasks + cards + read + quick) + (st?.mocks || []).filter((m) => (m.t || 0) < before).reduce((s, m) => s + Math.round((m.durationSec || 0) / 60), 0);
}

/** Number of a topic on the path of its subject, for the time before its name is known. */
export const numberOf = (s, id) => { const i = CORE[s].indexOf(id); return 1 + (i < 0 ? CORE[s].length + REST[s].indexOf(id) : i); };
export const keyOf = (x) => `${x.s}|${x.kind}|${x.id ?? x.n ?? ''}`;

/* ---------- what is known about a subject, with the time it happened ---------- */
function digest(s, st = {}, now) {
  const at = {}, seen = {}, set = (id, t) => { if (!(at[id] <= t)) at[id] = t; }, steps = st.settings?.steps || {};
  for (const [id, m] of Object.entries(st.mastery || {})) for (const w of m?.soloWins || []) if (w && inForm(id, w.seed)) set(id, num(w.t));
  for (const a of st.attempts || []) { if (!a) continue; if (a.mode !== 'mock') seen[a.type] = Math.max(seen[a.type] || 0, num(a.t)); if (a.ok && a.mode !== 'diagnose' && a.mode !== 'help' && inForm(a.type, a.seed)) set(a.type, num(a.t)); }
  const topics = [...SPRINT[s.id].map((id) => [id, 'A']), ...CORE[s.id].filter((id) => !SPRINT[s.id].includes(id)).map((id) => [id, 'B']), ...REST[s.id].map((id) => [id, 'C'])].map(([id, level]) => {
    if (readOnly(s.id, id) && steps[id]?.v) set(id, num(steps[id].v));
    return { id, level, at: at[id] ?? Infinity, v: steps[id]?.v || Infinity, g: steps[id]?.g || Infinity, seen: seen[id] || 0, due: at[id] != null && st.mastery?.[id]?.nextDue && !masteryProgress(st, id, s.date, now).mastered ? st.mastery[id].nextDue : Infinity };
  });
  for (const l of ['A', 'B', 'C']) { const own = topics.filter((x) => x.level === l); own.forEach((x, i) => { x.place = (own.length - i) / own.length; x.i = i; }); }
  return { s, st, topics, mocks: (st.mocks || []).filter((m) => m && num(m.max) >= s.points * 0.6).map((m) => num(m.t)).sort((a, b) => a - b), sheet: steps._sheet?.v || Infinity, brief: st.settings?.way === 'endspurt' };
}
const base = (s, level, short) => (s === 'mathe' ? (short ? 40 : { A: 60, B: 30, C: 25 }[level]) : short ? 25 : { A: 40, B: 30, C: 10 }[level]);
/** Own pace: real time against expected time of topics that were learned in one go. Known after four of them. */
function paceOf(cx, t) {
  const l = cx.flatMap((c) => c.topics.filter((x) => x.level !== 'C' && x.at < t && x.v < x.at && x.at - x.v < 90 * 6e4).map((x) => [10 + (x.at - x.v) / 6e4, base(c.s.id, x.level, x.g > x.at)]));
  return l.length < 4 ? 1 : Math.min(1.5, Math.max(0.75, sum(l, (x) => x[0]) / sum(l, (x) => x[1])));
}
const isDone = (cx, x, t = Infinity) => { const c = cx.find((y) => y.s.id === x.s), of = (id) => c.topics.find((y) => y.id === id);
  return x.kind === 'topic' ? of(x.id).at < t : x.kind === 'mock' ? c.mocks.filter((m) => m < t).length >= x.n : x.kind === 'sheet' ? c.sheet < t : false; };

/* ---------- one plan: what goes in, then on which day ---------- */
/** t: progress before this moment counts. cap0: minutes left on the first day. skip: items that are taken care of already. */
function build(...args) {
  // first with every mock exam; only if that costs a core topic or puts new topics on the last days, the core goes first
  const all = make(true, ...args); if (!all.lost && all.tight !== 'cut' && all.late < 1) return all; const core = make(false, ...args); return all.tight !== 'cut' && all.late <= core.late + 2 ? all : core;
}
function make(mocksFirst, cx, per, t, start, { cap0, skip = new Set() } = {}) {
  const live = cx.map((c) => ({ ...c, x: gap(start, new Date(c.s.date + 'T00:00')) })).filter((c) => c.x > 0), N = Math.max(0, ...live.map((c) => c.x)), pace = paceOf(cx, t), dropped = [];
  const exam = (i) => cx.some((c) => gap(start, new Date(c.s.date + 'T00:00')) === i), own = (i) => live.filter((c) => c.x - 1 === i);
  const cap = Array.from({ length: N }, (_, i) => { if (!i && cap0 != null) return cap0; const r = ruleOf(plus(start, i)); return BLOCK * Math.max(r.min || 0, Math.min(per, r.max ?? (exam(i) ? 0 : per))); });
  const fixed = cap.map(() => []), used = (i) => sum(fixed[i], (x) => x.min), rest = [];
  const has = (x) => skip.has(keyOf(x)), minOf = (c, y, short) => { const m = base(c.s.id, y.level, short && y.level === 'A') * pace; return five(y.level === 'C' && !(y.v < t) ? m : m * (y.g < t ? 0.5 : y.v < t ? 0.75 : 1)); };

  // open topics, best first
  for (const c of live) {
    c.end = c.x - 2; c.all = c.topics.filter((y) => y.level === 'A'); c.got = c.all.filter((y) => y.at < t || has({ s: c.s.id, kind: 'topic', id: y.id })).length; c.half = Math.ceil(c.all.length / 2);
    c.open = c.topics.filter((y) => !(y.at < t) && !has({ s: c.s.id, kind: 'topic', id: y.id })).map((y) => ({ s: c.s.id, kind: 'topic', id: y.id, level: y.level, min: minOf(c, y, true), long: minOf(c, y, false), short: y.level === 'A', y, c, end: c.end, ...(y.v < t || y.g < t ? { started: true } : {}), worth: (c.s.share * y.place) / minOf(c, y, true) }));
    c.need = c.mocks.filter((m) => m < t).length; c.last = c.x - 1;
  }
  const A = live.flatMap((c) => c.open.filter((x) => x.level === 'A')), best = (l) => l.sort((a, b) => b.worth - a.worth || a.y.i - b.y.i);
  const mockOf = (c, n, extra = 15) => ({ s: c.s.id, kind: 'mock', n, level: n === 1 ? 'M' : c.s.id === 'mathe' ? 'B' : 'C', min: c.s.minutes + extra, c });
  const wants = (c, n) => c.need < n && !has(mockOf(c, n)), dayOf = (c, k) => gap(start, new Date((MOCK[c.s.date]?.[k] || c.s.date) + 'T00:00'));
  // the last day before an exam belongs to that exam alone
  const room = (i) => (own(i).length ? 0 : Math.max(0, cap[i] - used(i)));
  let floor = -1; // up to this day not even the core fits
  /** Does every deadline still hold with these extra items? */
  const holds = (more = []) => { const l = [...rest, ...more]; for (const e of new Set(l.map((x) => x.end))) { let free = 0, low = 0; for (let i = 0; i <= e; i++) { free += room(i); if (i > floor) low += room(i); } if (sum(l.filter((x) => x.end <= e), (x) => x.min) > free || (floor >= 0 && sum(l.filter((x) => x.end <= e && RANK[x.level] > 1), (x) => x.min) > low)) return false; } return true; };
  const fine = (x) => x.end >= 0 && holds([x]);
  const errs = cap.map(() => 0), lateRoom = (i) => cap[i] - used(i) - 15 * errs[i];
  const duty = (i) => sum(own(i), (c) => BLOCK * (c.s.sheet ? 2 : 1) + (dayOf(c, 0) === i ? c.s.minutes : 0));
  const spare = (k) => { const mine = sum(fixed[k].filter((x) => x.c.last === k), (x) => x.min); return Math.max(duty(k), mine) + used(k) - mine; };
  /** Only if nothing else is possible: a core topic on a last day, of this exam or in time that is really left over there. */
  const late = (x) => { if (x.level !== 'A') return false; const i = lateRoom(x.c.last) >= x.min ? x.c.last : cap.findIndex((m, k) => k <= x.end && own(k).length && m - spare(k) >= x.min); if (i >= 0) fixed[i].push(x); return i >= 0; };
  const take = (l) => { for (const x of l) { if (fine(x)) rest.push(x); else if (!late(x)) { dropped.push(x); if (x.level === 'A') floor = Math.max(floor, x.end); } } };
  const inPlan = (c, before = N) => c.got + [...rest, ...fixed.slice(0, before).flat()].filter((x) => x.c === c && x.level === 'A' && x.kind === 'topic').length;
  /** A mock exam on its best day, otherwise the next one that works. Half of the main topics come before it. */
  function mock(c, n, days) {
    for (const i of days) {
      if (i < 0 || i >= N || i > c.last || (own(i).length && i !== c.last) || inPlan(c, i) < c.half) continue; const x = mockOf(c, n), alone = !fixed[i].some((y) => y.kind === 'mock');
      if (used(i) + x.min > cap[i] + (alone && cap[i] >= BLOCK * 2 ? OVER : 0)) continue;
      const first = rest.filter((y) => y.c === c && y.level === 'A').sort((a, b) => a.y.i - b.y.i).slice(0, Math.max(0, c.half - c.got)), old = first.map((y) => y.end);
      fixed[i].push(x); first.forEach((y) => { y.end = Math.min(y.end, i - 1); }); if (first.every((y) => y.end >= 0) && holds()) return true;
      fixed[i].pop(); first.forEach((y, k) => { y.end = old[k]; });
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
  // 3. repeats of what is solved already, on the day they are due, at most 30 minutes a day
  const dues = live.flatMap((c) => c.topics.filter((y) => y.at < t && y.due < Infinity && y.level !== 'C').map((y) => ({ c, y, i: Math.max(0, gap(start, day0(y.due))) }))).filter((d) => d.i <= d.c.end).sort((a, b) => RANK[a.y.level] - RANK[b.y.level] || a.y.i - b.y.i), again = new Set();
  for (let i = 0; i < N; i++) {
    if (own(i).length || !cap[i]) continue; let n = 0; const wait = live.filter((c) => i <= c.end).map((c) => [c, dues.filter((d) => d.c === c && d.i <= i && !again.has(d))]).filter(([c, l]) => (l.length > 2 || (l.length > 1 && c.end === i)) && !(!i && skip.has(`${c.s.id}|repeat|`))).sort((a, b) => b[1].length - a[1].length).slice(0, 2); // in proper bundles, two subjects a day
    for (const [c, l] of wait) { const now = l.slice(0, 5 - n), x = { s: c.s.id, kind: 'repeat', level: now[0]?.y.level, min: five(now.length * 6), ids: now.map((d) => d.y.id), c }; if (now.length < 2 || used(i) + x.min > cap[i]) continue; fixed[i].push(x); if (holds()) { n += now.length; now.forEach((d) => again.add(d)); } else fixed[i].pop(); }
  }
  // 4. more time per mock exam and per topic, then everything outside the core
  if (floor < 0) for (const x of fixed.flat().filter((y) => y.kind === 'mock')) { const i = fixed.findIndex((l) => l.includes(x)); x.min += 15; if (used(i) > cap[i] || !holds()) x.min -= 15; }
  for (const x of best(rest.filter((y) => y.level === 'A' && !y.c.brief && y.end > floor))) { const m = x.min; x.min = x.long; x.short = false; if (!holds()) { x.min = m; x.short = true; } }
  const small = live.flatMap((c) => c.open.filter((x) => x.level !== 'A')); for (const x of small.filter((y) => y.c.brief)) dropped.push({ ...x, chosen: true });
  const two = live.find((c) => c.s.id === 'mathe' && c.has === 1 && wants(c, 2) && !c.brief), extra = two ? [{ level: 'B', worth: two.s.share / 120, second: two, y: { i: 0 } }] : [];
  for (const x of [...best([...small.filter((y) => y.level === 'B' && !y.c.brief), ...extra]), ...best(small.filter((y) => y.level === 'C' && !y.c.brief))]) if (x.second) { const c = x.second, w = Math.max(0, dayOf(c, 1)); if (!mock(c, 2, Array.from({ length: Math.max(0, c.last - w - 1) }, (_, k) => w + k))) lost.push(mockOf(c, 2)); } else take([x]);
  if (!dropped.length) for (const c of live) if (c.s.id !== 'mathe' && c.need + (c.has ? 1 : 0) === 1 && wants(c, 2)) mock(c, 2, anyDay(c).slice().reverse().filter((i) => !fixed[i]?.some((y) => y.kind === 'mock')));

  for (const c of live) { const l = fixed.flat().filter((x) => x.kind === 'mock' && x.c === c); if (l.length > 1) l.forEach((x, k) => { x.n = c.need + k + 1; }); } // the earlier one counts first

  // on which day: a few subjects a day in proper pieces, the one with the most open work per remaining time first
  const days = cap.map((_, i) => ({ items: fixed[i], p: {} })), order = (a, b) => Boolean(b.started) - Boolean(a.started) || RANK[a.level] - RANK[b.level] || a.y.i - b.y.i, todo = new Map(live.map((c) => [c, rest.filter((x) => x.c === c).sort(order)]));
  const wait = new Map(live.map((c) => { const l = Math.max(0, ...c.topics.flatMap((y) => [y.at, y.v]).filter((z) => z < t)); return [c, l ? Math.min(4, Math.max(1, gap(day0(l), start))) : 2]; }));
  for (let i = 0; i < N; i++) {
    const all = room(i), got = new Map(), left = () => all - sum([...got.values()], (x) => x); if (all < 5) { live.forEach((c) => wait.set(c, wait.get(c) + (cap[i] ? 1 : 0))); continue; }
    const later = (e) => { let f = 0; for (let k = i + 1; k <= e; k++) f += room(k); return f; }, queue = () => [...todo.values()].flat();
    /** Leave enough time for everything that has to be done earlier. */
    const safe = (x) => [...new Set(queue().filter((y) => y.end < x.end).map((y) => y.end))].every((e) => sum(queue().filter((y) => y.end <= e), (y) => y.min) <= later(e) + left() - x.min + 10);
    const next = (c) => todo.get(c).find((x) => x.end >= i && (RANK[x.level] < 2 || i > floor)), press = (c, lv) => { const l = todo.get(c).filter((x) => x.level === lv); return l.length ? sum(l, (x) => x.min) / Math.max(1, later(c.end) + all) : 0; };
    const lv = live.map(next).filter(Boolean).map((x) => x.level).sort()[0]; if (!lv) continue;
    const list = live.filter((c) => next(c)?.level === lv || next(c)?.started).map((c) => [c, (press(c, lv) + 0.01) * (0.6 + 0.5 * wait.get(c)) * (next(c).started ? 3 : 1)]).sort((a, b) => b[1] - a[1]).slice(0, all >= 300 ? 4 : all >= 135 ? 3 : all >= 60 ? 2 : 1), tot = sum(list, (x) => x[1]);
    const share = new Map(list.map(([c, p]) => [c, Math.min(all / 2, (all * p) / tot)])), put = (c, x) => { todo.get(c).splice(todo.get(c).indexOf(x), 1); days[i].items.push(x); got.set(c, (got.get(c) || 0) + x.min); };
    const lack = (c) => share.get(c) - (got.get(c) || 0);
    for (let go = true; go;) { go = false; for (const [c] of list.slice().sort((a, b) => lack(b[0]) - lack(a[0]))) { const x = next(c); if (x && lack(c) >= x.min * 0.4 && x.min <= left() + OVER && safe(x)) { put(c, x); go = true; break; } } }
    // fill the day: first the subjects of today, then any other
    for (let step = 0; step < 4 && left() >= 10; step++) for (let go = true; go && left() >= 10;) { go = false; const from = live.filter((c) => next(c) && (step % 2 || got.has(c)) && (step > 1 || (got.get(c) || 0) + sum(fixed[i].filter((y) => y.c === c && y.kind === 'repeat'), (y) => y.min) + next(c).min <= Math.max(all, cap[i]) / 2 + OVER || live.filter((z) => next(z)).length < 2)).sort((a, b) => RANK[next(a).level] - RANK[next(b).level] || press(b, next(b).level) - press(a, next(a).level)); for (const c of from) { const x = next(c); if (x.min <= left() + (left() >= x.min / 2 ? OVER : 0) && safe(x)) { put(c, x); go = true; break; } } }
    list.forEach(([c, p]) => { days[i].p[c.s.id] = p; }); live.forEach((c) => wait.set(c, got.has(c) ? 1 : wait.get(c) + 1));
  }
  // whole items do not always fit into the gaps: move, shorten, push out something less important, and only then leave out
  const load = (i) => sum(days[i].items, (x) => x.min), kinds = (i) => new Set(days[i].items.map((y) => y.s)).size;
  const early = (x, i) => days.slice(i + 1).some((d) => d.items.some((y) => y.c === x.c && y.kind === 'topic' && RANK[y.level] < RANK[x.level])); // something more important of this subject comes later
  /** A day with room, best one that has this subject already or few others, late rather than early. */
  const spot = (x) => { let at = -1, best = Infinity; for (let i = Math.max(0, RANK[x.level] > 1 ? floor + 1 : 0); i <= x.end; i++) { if (!cap[i] || own(i).length || load(i) + x.min > cap[i] + OVER || early(x, i)) continue; const v = days[i].items.some((y) => y.c === x.c) ? 0 : kinds(i); if (v <= best) { best = v; at = i; } } return at; };
  for (const x of [...todo.values()].flat().sort((a, b) => RANK[a.level] - RANK[b.level] || b.worth - a.worth)) {
    let i = spot(x); if (i < 0 && x.level === 'A' && !x.short) { x.short = true; x.min = five(minOf(x.c, x.y, true)); i = spot(x); }
    if (i < 0 && x.level === 'A') for (let k = 0; k <= x.end && i < 0; k++) { if (own(k).length || !cap[k]) continue; const low = days[k].items.filter((y) => y.kind === 'repeat' || (y.kind === 'topic' && RANK[y.level] > 1)).sort((a, b) => (a.kind === 'repeat') - (b.kind === 'repeat') || RANK[b.level] - RANK[a.level] || a.worth - b.worth); if (load(k) - sum(low, (y) => y.min) + x.min > cap[k] + OVER) continue; while (load(k) + x.min > cap[k] + OVER) { const y = low.shift(); days[k].items.splice(days[k].items.indexOf(y), 1); if (y.kind === 'topic') dropped.push(y); } i = k; }
    if (i < 0 && x.level === 'A' && load(x.c.last) + x.min + 15 * errs[x.c.last] <= cap[x.c.last]) i = x.c.last;
    if (i >= 0) days[i].items.push(x); else { dropped.push(x); if (x.level === 'A') floor = Math.max(floor, x.end); }
  }
  // a gap that is left: the most important of what was left out
  for (const x of dropped.filter((y) => !y.chosen && y.y).sort((a, b) => RANK[a.level] - RANK[b.level] || b.worth - a.worth)) {
    let at = -1; for (let i = Math.max(0, x.level === 'A' ? 0 : floor + 1); i <= x.end && at < 0; i++) if (cap[i] && !own(i).length && load(i) + x.min <= cap[i] + (x.level === 'A' ? OVER : 0) && (x.min > 20 || days[i].items.some((y) => y.c === x.c)) && !early(x, i)) at = i;
    if (at >= 0) { days[at].items.push(x); dropped.splice(dropped.indexOf(x), 1); }
  }
  // fewer subjects a day: a single topic changes places with one of the same length on a day that has its subject already
  const alone = (i, x) => days[i].items.filter((y) => y.c === x.c).length === 1, plain = (y) => y.kind === 'topic' && !y.started, sorted = (y, k) => !early(y, k) && !days.slice(0, k).some((d) => d.items.some((v) => v.c === y.c && v.kind === 'topic' && RANK[v.level] > RANK[y.level]));
  for (let i = 0; i < N; i++) for (const x of days[i].items.filter(plain)) {
    if (own(i).length || kinds(i) < 4 || !alone(i, x)) continue;
    for (let j = 0, go = true; j < N && go; j++) { if (j === i || own(j).length || j > x.end || !days[j].items.some((y) => y.c === x.c)) continue;
      const z = days[j].items.find((y) => plain(y) && y.c !== x.c && y.min === x.min && y.level === x.level && y.end >= i && sorted(y, i) && days[i].items.some((v) => v.c === y.c)); if (!z || !sorted(x, j) || sum(days[j].items.filter((y) => y.c === x.c), (y) => y.min) + x.min > cap[j] / 2 + OVER) continue;
      days[i].items[days[i].items.indexOf(x)] = z; days[j].items[days[j].items.indexOf(z)] = x; go = false; }
  }
  // best topics first, also after moving things around
  for (const c of live) {
    const groups = {}; for (const d of days) for (const x of d.items) if (x.c === c && x.kind === 'topic' && !x.started) (groups[x.level] ||= []).push([d, d.items.indexOf(x), x, x.min, x.short]);
    for (const l of Object.values(groups)) { const xs = l.map((g) => g[2]).sort(order); l.forEach(([d, k, , min, short], j) => { d.items[k] = Object.assign(xs[j], { min, short }); }); }
  }
  // the evening before: own mistakes, in the time that is left
  for (let i = 0; i < N; i++) {
    let l = own(i).filter((c) => !has({ s: c.s.id, kind: 'errors' }) && (c.topics.some((y) => y.at < t && y.level !== 'C') || days.slice(0, i + 1).some((d) => d.items.some((x) => x.c === c && x.kind !== 'sheet')))); const free = cap[i] - load(i), wrote = (c) => days[i].items.some((x) => x.kind === 'mock' && x.c === c);
    if (Math.floor(free / Math.max(1, l.length)) < 15) l = l.filter((c) => !wrote(c)); while (l.length && free / l.length < 15) l.pop();
    for (const c of l) days[i].items.push({ s: c.s.id, kind: 'errors', level: 'A', min: Math.min(BLOCK, Math.floor(free / l.length / 5) * 5), c });
  }
  const KIND = { mock: 0, topic: 1, repeat: 2, sheet: 3, errors: 4 };
  for (const d of days) { const p = (x) => d.p[x.s] || 0, began = (s) => d.items.some((x) => x.s === s && x.started), exams = (x) => (x.kind === 'mock' ? 0 : 1); d.items.sort((a, b) => exams(a) - exams(b) || (KIND[a.kind] > 2) - (KIND[b.kind] > 2) || (a.kind === 'mock' ? 0 : began(b.s) - began(a.s)) || (a.s === b.s ? 0 : a.c.x - b.c.x && !p(a) && !p(b) ? a.c.x - b.c.x : p(b) - p(a) || (a.s < b.s ? -1 : 1)) || KIND[a.kind] - KIND[b.kind] || (a.kind === 'topic' ? order(a, b) : 0)); }
  const out = [...dropped, ...lost], shown = days.flatMap((d) => d.items);
  return { lost: lost.length, late: days.reduce((s, d, i) => s + (own(i).length ? d.items.filter((x) => x.kind === 'topic').length : 0), 0), cap, days: days.map((d) => d.items.map(clean)), dropped: out.map(({ s, kind, id, n, level, min, chosen }) => ({ s, kind, ...(id ? { id } : { n }), level, min, ...(chosen ? { chosen } : {}) })),
    tight: dropped.some((x) => x.level === 'A') ? 'cut' : shown.some((x) => x.short && !x.c.brief) ? 'short' : out.some((x) => !x.chosen) ? 'core' : 'ok' };
}
const clean = ({ s, kind, id, n, min, level, short, started, ids }) => ({ s, kind, ...(id ? { id } : {}), ...(n ? { n } : {}), ...(ids ? { ids } : {}), min, level, ...(short ? { short } : {}), ...(started ? { started } : {}) });

/** Blocks that still fit into today, breaks included. */
function blocksLeft(now) { const r = ruleOf(new Date(now)), at = (h) => { const d = new Date(now); d.setHours(h, 0, 0, 0); return +d; }; return Math.max(0, Math.floor((at(r.end || 22) - Math.max(now, r.from ? at(r.from) : 0)) / 6e4 / PACE)); }
function noteOf(date, items, exams) {
  const m = items.filter((x) => x.kind === 'mock').length, r = ruleOf(date), t = [];
  if (m > 1) t.push(exams.length ? 'Beide Probeklausuren direkt hintereinander, wie in der echten Klausur.' : 'Generalprobe: jede Probeklausur mit Uhr auf Papier, dazwischen eine Pause.');
  if (r.note && (items.length || r.max === 0)) t.push(r.note); return t.join(' ');
}

/**
 * The whole plan. was: blocks per day that were set yesterday, for an honest „was blieb offen“.
 * @returns {{days: {date: Date, exams: string[], note: string, limit: number, items: object[], blocks: {id: string, n: number, min: number}[]}[], dropped: object[], tight: string, more: {blocks: number, topics: number}|null, missed: object[]}}
 */
export function plan(subjects, states, perDay = 4, now = Date.now(), was = perDay) {
  const start = day0(now), mid = +start, live = subjects.filter((s) => !s.ext && CORE[s.id]), last = Math.max(-1, ...live.map((s) => gap(start, new Date(s.date + 'T00:00'))));
  if (last < 0) return { days: [], dropped: [], tight: 'ok', more: null, missed: [] };
  const cx = live.map((s) => digest(s, states[s.id] || undefined, now)), end = mid + DAY, of = (s) => cx.find((c) => c.s.id === s);
  // today is fixed at midnight, then only ticked off; what no longer fits into today moves on at once
  const worked = (s) => { const st = of(s).st; return minutesDone(st) - minutesDone(st, mid) - sum((st.mocks || []).filter((m) => m.t >= mid), (m) => Math.round((m.durationSec || 0) / 60)); };
  const done = (x) => (x.kind === 'repeat' ? x.ids.every((id) => of(x.s).topics.find((y) => y.id === id).seen >= mid) : x.kind === 'errors' ? worked(x.s) >= x.min * 0.6 : isDone(cx, x));
  const seenToday = cx.map((c) => ({ ...c, topics: c.topics.map((y) => (y.at < mid && y.seen >= mid && y.due > end ? { ...y, due: mid } : y)) })); // repeated today: it was due today
  const first = build(seenToday, perDay, mid, start).days[0] || [], today = first.map((x) => ({ ...x, done: done(x) })), time = Math.min(blocksLeft(now), Math.max(perDay, ruleOf(start).min || 0)) * BLOCK;
  let sumUp = 0, keep = today.filter((x) => x.done || (time && sumUp + x.min <= time + OVER && (sumUp += x.min)));
  if (time && today.some((x) => !x.done) && keep.every((x) => x.done)) { const taken = new Set(keep.map(keyOf)); keep = [...keep, ...(build(cx, perDay, Infinity, start, { cap0: time, skip: taken }).days[0] || []).filter((x) => !taken.has(keyOf(x))).map((x) => ({ ...x, done: false }))]; }
  const have = new Set(keep.map(keyOf)), more1 = cx.flatMap((c) => [...c.topics.filter((y) => y.at >= mid && y.at < end).map((y) => ({ s: c.s.id, kind: 'topic', id: y.id, min: five(base(c.s.id, y.level)), level: y.level })), ...c.mocks.map((m, i) => ({ s: c.s.id, kind: 'mock', n: i + 1, min: c.s.minutes, level: 'M', m })).filter((x) => x.m >= mid && x.m < end).map(({ m, ...x }) => x)]).filter((x) => !have.has(keyOf(x))).map((x) => ({ ...x, done: true, extra: true }));
  const ahead = (per, cap0) => build(cx, per, Infinity, start, { cap0, skip: have }), rest = ahead(perDay, 0), days = [];
  for (let i = 0; i <= last; i++) {
    const date = plus(start, i), exams = live.filter((s) => gap(start, new Date(s.date + 'T00:00')) === i).map((s) => s.id), items = i ? rest.days[i] || [] : [...keep, ...more1], by = {};
    for (const x of items) if (!x.extra) by[x.s] = (by[x.s] || 0) + x.min;
    const lastDay = live.filter((s) => gap(start, new Date(s.date + 'T00:00')) === i + 1).map((s) => s.id);
    days.push({ date, exams, note: noteOf(date, items, lastDay), limit: (i ? rest.cap[i] || 0 : BLOCK * Math.max(ruleOf(date).min || 0, Math.min(perDay, ruleOf(date).max ?? (exams.length ? 0 : perDay)))) / BLOCK, items, blocks: Object.entries(by).map(([id, min]) => ({ id, min, n: Math.max(0.5, Math.round((min / BLOCK) * 2) / 2) })) });
  }
  // one more block a day: how many topics would that bring back?
  const lost = (l) => l.filter((x) => x.kind === 'topic' && !x.chosen).length, gain = perDay < 8 && lost(rest.dropped) ? lost(rest.dropped) - lost(ahead(perDay + 1, blocksLeft(now) * BLOCK > time ? BLOCK : 0).dropped) : 0;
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
  if (x.kind === 'mock') return 'mock/next'; if (x.kind === 'sheet') return 'sheet';
  if (x.kind === 'repeat') { const due = (id) => st?.mastery?.[id]?.nextDue || 0; return to(x.ids.slice().sort((a, b) => due(a) - due(b))[0], 'solo'); }
  // own mistakes: the topic that lost the most in the last mock exam, else the one with the most open mistakes
  const by = Object.entries((st?.mocks || []).at(-1)?.byType || {}).map(([id, b]) => [id, b.max - b.got]).filter(([id, l]) => l > 0.4 && !(st.attempts || []).some((a) => a.type === id && a.ok && a.mode !== 'mock' && a.t > st.mocks.at(-1).t)), miss = Object.entries(st?.miss || {}).filter(([id, n]) => n > 0 && [...CORE[x.s], ...REST[x.s]].includes(id)), pick = (by.length ? by : miss).sort((a, b) => b[1] - a[1])[0];
  return pick ? to(pick[0], 'solo') : 'mixed';
}

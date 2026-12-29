/**
 * Joins two copies of a subject's progress so that nothing learned on either device is lost.
 * base = what both sides last agreed on (null if unknown), l = this device, r = server.
 */
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const arr = (x) => (Array.isArray(x) ? x : []);
const keys = (...o) => [...new Set(o.flatMap((x) => Object.keys(obj(x))))];
const num = (x) => Number(x) || 0;

/** JSON with sorted keys, so equal content gives equal text. */
export const stable = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const same = (a, b) => stable(a) === stable(b);

function union(a, b, id) {
  const m = new Map(); for (const x of [...arr(b), ...arr(a)]) if (x) m.set(id(x), x);
  return [...m.values()].sort((x, y) => num(x.t) - num(y.t) || (id(x) < id(y) ? -1 : 1));
}
/** Per key: whoever changed it since base wins; if both did, this device. Without base the server wins. */
function threeWay(b, l, r) {
  const out = {};
  for (const k of keys(b, l, r)) {
    const L = obj(l)[k], R = obj(r)[k], mine = b ? !same(L, obj(b)[k]) : R === undefined, v = mine ? L : R;
    if (v !== undefined) out[k] = v;
  }
  return out;
}
const steps = (l, r) => Object.fromEntries(keys(l, r).map((t) => [t, Object.fromEntries(keys(obj(l)[t], obj(r)[t]).map((k) => [k, Math.min(...[obj(l)[t]?.[k], obj(r)[t]?.[k]].filter(Boolean))]).filter(([, v]) => Number.isFinite(v)))]));

function mastery(l, r) {
  if (!l || !r) return l || r;
  const later = num(l.lastReview) > num(r.lastReview) || (num(l.lastReview) === num(r.lastReview) && num(l.nextDue) >= num(r.nextDue)) ? l : r;
  const wins = new Map();
  for (const w of [...arr(l.soloWins), ...arr(r.soloWins)].sort((a, b) => a.t - b.t)) if (!wins.has(String(w.seed))) wins.set(String(w.seed), w);
  return { ...later, soloWins: [...wins.values()] };
}

const TALK = 12, ROOM = 200000;
const size = (x) => String(x.text).length + String(x.read ?? '').length + (x.pics ? stable(x.pics).length : 0) + 60;
/** The same message from two sides: every field on its own takes the larger value, so pictures and the copy of the sheet stay and the order does not matter. */
function message(a, b) {
  if (!a || a === b) return b; const out = { ...a, ...b };
  for (const k of keys(a, b)) if (a[k] !== undefined && (b[k] === undefined || (k === 'text' ? String(a[k]) > String(b[k]) : stable(a[k]) > stable(b[k])))) out[k] = a[k];
  return out;
}
/** Talks with the tutor: both sides together, the last 12 messages of a topic, nothing from before it was cleared. The newest talks win if all of them get too large to store. */
export function talks(l, r) {
  const chatAt = {}, all = [], chat = {}; let room = ROOM;
  for (const id of keys(l?.chatAt, r?.chatAt)) chatAt[id] = Math.max(num(obj(l?.chatAt)[id]), num(obj(r?.chatAt)[id]));
  for (const id of keys(l?.chat, r?.chat)) {
    const m = new Map();
    for (const x of [...arr(obj(l?.chat)[id]), ...arr(obj(r?.chat)[id])]) { if (!x || num(x.t) <= num(chatAt[id])) continue; const k = `${x.t}|${x.role}`; m.set(k, message(m.get(k), x)); }
    all.push(...[...m.values()].sort((a, b) => a.t - b.t || (a.role < b.role ? 1 : -1)).slice(-TALK).map((x) => ({ id, x })));
  }
  all.sort((a, b) => b.x.t - a.x.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.x.role < b.x.role ? -1 : 1));
  for (const { id, x } of all) if ((room -= size(x)) > 0) (chat[id] ||= []).unshift(x);
  return { chat, chatAt };
}

/* ---------- own mistakes: store.errs = { id: { t, u, topic, skill, title, wrong, right, rule, src, pic, seen, good, off } } ---------- */
const ERRS = 150, TIMES = 12;
const times = (...x) => [...new Set(x.flatMap(arr).map(num).filter(Boolean))].sort((a, b) => a - b).slice(-TIMES), top = (x) => x.at(-1) || 0;
const gone = (e) => (e.off === true ? num(e.u) : num(e.off));
/**
 * One mistake from two sides, the same in any order. u = when its text was last written (or it was removed), the newer text wins.
 * seen and good only grow. off = when it was removed: it stays removed until the mistake happens again.
 */
export function joinErr(l, r) {
  const text = ({ t, seen, good, off, ...x }) => x, a = text(l), b = text(r), seen = times(l.seen, r.seen), off = Math.max(gone(l), gone(r));
  return { ...(num(a.u) > num(b.u) || (num(a.u) === num(b.u) && stable(a) >= stable(b)) ? a : b), t: Math.min(num(l.t) || Infinity, num(r.t) || Infinity, seen[0] || Infinity), seen, good: times(l.good, r.good), off: off > top(seen) ? off : false };
}
const day = (t) => new Date(t).setHours(0, 0, 0, 0);
/** 'off' removed, 'safe' right on two different days since it last happened, 'wait' right today, else 'due'. */
export function errState(e, now = Date.now()) {
  if (e.off) return 'off'; const days = [...new Set(arr(e.good).filter((t) => t > top(arr(e.seen))).map(day))];
  return days.length > 1 ? 'safe' : days.length && day(now) <= days[0] ? 'wait' : 'due';
}
/** Both books together. Over 150 the removed ones go first, then the safe ones, then the oldest. */
export function errBook(l, r) {
  const all = []; for (const id of keys(l, r)) { const a = obj(obj(l)[id]), b = obj(obj(r)[id]), x = a.u ? a : b, y = b.u ? b : a; if (x.u) all.push([id, joinErr(x, y)]); }
  const rank = ([, e]) => ({ off: 0, safe: 1 })[errState(e)] ?? 2, last = ([, e]) => Math.max(top(e.seen), top(e.good), num(e.off));
  if (all.length > ERRS) all.sort((a, b) => rank(b) - rank(a) || last(b) - last(a) || (a[0] < b[0] ? -1 : 1)).length = ERRS;
  return Object.fromEntries(all);
}

export function merge(base, l, r) {
  const b = base ? obj(base) : null, attempts = union(l.attempts, r.attempts, (a) => `${a.t}|${a.type}|${a.seed}|${a.mode}`);
  const runs = {}, miss = {}, known = {}, mast = {}, twice = {}; // the same answer with a mistake, written down by both devices, is one attempt
  if (b) { const own = (s) => new Set(arr(s.attempts).filter((a) => String(a?.seed).startsWith('err:')).map((a) => `${a.type}|${a.seed}`)), L = own(l), R = own(r), B = own(b); for (const k of L) if (R.has(k) && !B.has(k)) { const t = k.split('|')[0]; twice[t] = (twice[t] || 0) + 1; } }
  for (const t of keys(l.runs, r.runs)) {
    const L = obj(obj(l.runs)[t]), R = obj(obj(r.runs)[t]), B = obj(obj(b?.runs)[t]), done = attempts.filter((a) => a.type === t);
    const add = (k, seen) => (b ? num(R[k]) + Math.max(0, num(L[k]) - num(B[k]) - (k === 'n' ? num(twice[t]) : 0)) : Math.max(num(L[k]), num(R[k]), seen));
    const n = add('n', done.length); runs[t] = { n, ok: Math.min(n, add('ok', done.filter((a) => a.ok).length)) };
  }
  for (const t of keys(l.miss, r.miss)) {
    const L = num(obj(l.miss)[t]), R = num(obj(r.miss)[t]);
    miss[t] = b ? Math.max(0, R + L - num(obj(b.miss)[t]) - num(twice[t])) : Math.max(L, R);
  }
  for (const k of keys(l.known, r.known)) {
    const L = Boolean(obj(l.known)[k]), R = Boolean(obj(r.known)[k]);
    known[k] = b ? (L !== Boolean(obj(b.known)[k]) ? L : R) : L || R;
  }
  for (const t of keys(l.mastery, r.mastery)) mast[t] = mastery(obj(l.mastery)[t], obj(r.mastery)[t]);
  const q = {}; for (const k of keys(l.q, r.q)) { const L = obj(l.q)[k], R = obj(r.q)[k]; q[k] = !L || !R ? L || R : num(L.t) > num(R.t) || (num(L.t) === num(R.t) && stable(L) >= stable(R)) ? L : R; }
  const ls = obj(l.settings), rs = obj(r.settings), settings = threeWay(b?.settings, ls, rs);
  if (ls.steps || rs.steps) settings.steps = steps(ls.steps, rs.steps);
  if (ls.sheet || rs.sheet) {
    const bs = obj(b?.settings?.sheet); settings.sheet = threeWay(b ? bs : null, ls.sheet, rs.sheet);
    for (const k of keys(rs.sheet)) if (!bs[k] && obj(ls.sheet)[k] && !ls.sheet[k].on) settings.sheet[k] = rs.sheet[k]; // untouched default never replaces a choice
  }
  if (ls.theme) settings.theme = ls.theme; else delete settings.theme; // light/dark stays a choice per device
  return { ...r, ...l, known, miss, runs, q, mastery: mast, settings, ...talks(l, r), errs: errBook(l.errs, r.errs), attempts: attempts.slice(-600), mocks: union(l.mocks, r.mocks, (m) => `${m.t}|${m.label}|${m.got}`) };
}

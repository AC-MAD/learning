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
/** Talks with the tutor: both sides together, the last 12 messages of a topic, nothing from before it was cleared. The newest talks win if all of them get too large to store. */
export function talks(l, r) {
  const chatAt = {}, all = [], chat = {}; let room = ROOM;
  for (const id of keys(l?.chatAt, r?.chatAt)) chatAt[id] = Math.max(num(obj(l?.chatAt)[id]), num(obj(r?.chatAt)[id]));
  for (const id of keys(l?.chat, r?.chat)) {
    const m = new Map();
    for (const x of [...arr(obj(l?.chat)[id]), ...arr(obj(r?.chat)[id])]) { if (!x || num(x.t) <= num(chatAt[id])) continue; const k = `${x.t}|${x.role}`, o = m.get(k); if (!o || String(x.text) > String(o.text)) m.set(k, x); }
    all.push(...[...m.values()].sort((a, b) => a.t - b.t || (a.role < b.role ? 1 : -1)).slice(-TALK).map((x) => ({ id, x })));
  }
  all.sort((a, b) => b.x.t - a.x.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.x.role < b.x.role ? -1 : 1));
  for (const { id, x } of all) if ((room -= String(x.text).length + 60) > 0) (chat[id] ||= []).unshift(x);
  return { chat, chatAt };
}

export function merge(base, l, r) {
  const b = base ? obj(base) : null, attempts = union(l.attempts, r.attempts, (a) => `${a.t}|${a.type}|${a.seed}|${a.mode}`);
  const runs = {}, miss = {}, known = {}, mast = {};
  for (const t of keys(l.runs, r.runs)) {
    const L = obj(obj(l.runs)[t]), R = obj(obj(r.runs)[t]), B = obj(obj(b?.runs)[t]), done = attempts.filter((a) => a.type === t);
    const add = (k, seen) => (b ? num(R[k]) + Math.max(0, num(L[k]) - num(B[k])) : Math.max(num(L[k]), num(R[k]), seen));
    const n = add('n', done.length); runs[t] = { n, ok: Math.min(n, add('ok', done.filter((a) => a.ok).length)) };
  }
  for (const t of keys(l.miss, r.miss)) {
    const L = num(obj(l.miss)[t]), R = num(obj(r.miss)[t]);
    miss[t] = b ? Math.max(0, R + L - num(obj(b.miss)[t])) : Math.max(L, R);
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
  return { ...r, ...l, known, miss, runs, q, mastery: mast, settings, ...talks(l, r), attempts: attempts.slice(-600), mocks: union(l.mocks, r.mocks, (m) => `${m.t}|${m.label}|${m.got}`) };
}

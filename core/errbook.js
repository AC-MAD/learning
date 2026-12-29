/**
 * The student's own mistakes ("Fehlerheft"): what the assistant and the pages need, without any page content.
 * State: store.state.errs, joined by joinErr() in merge.js. The page itself is errpage.js.
 */
import { errState } from './merge.js';
export { errState };

/** Short, on one line, and with the typed prime the formulas of the site use. */
const DAY = 864e5, cut = (s, n) => { const t = String(s ?? '').replace(/″/g, "''").replace(/′/g, "'").replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

/** m = { title, wrong, right, rule, skill } from the assistant; ta = time of its answer, the same on every device. Returns the entry with its id, or null if there is nothing to keep. */
export function saveMistake(store, topicId, m, { ta = Date.now(), pic = null, src = 'foto' } = {}) {
  const title = cut(m?.title, 90), wrong = cut(m?.wrong, 200), right = cut(m?.right, 200); if (!topicId || !title || !(wrong || right)) return null;
  return store.addErr({ topic: topicId, skill: /^[a-z]{2,20}$/.test(m.skill || '') ? m.skill : null, title, wrong, right, rule: cut(m.rule, 300), src, pic: pic || null }, ta);
}
export const dropMistake = (store, id) => store.dropErr(id);

/** All entries that are not removed: due first, then those that wait, then safe ones. Inside a group the latest mistake first. */
export function mistakes(store, now = Date.now()) {
  const rank = { due: 0, wait: 1, safe: 2 };
  return Object.entries(store.state.errs || {}).map(([id, e]) => ({ id, ...e, state: errState(e, now) })).filter((e) => e.state !== 'off').sort((a, b) => rank[a.state] - rank[b.state] || b.seen.at(-1) - a.seen.at(-1));
}
/** How many wait for practice today. date = day of the exam: after it nothing is due any more. */
export const dueCount = (state, date, now = Date.now()) => (date && now >= new Date(date + 'T00:00').getTime() + DAY ? 0 : Object.values(state?.errs || {}).filter((e) => errState(e, now) === 'due').length);

/** Earlier mistakes for the assistant: at most 6 that do not sit yet, this topic first, then the frequent and recent ones. One line each. */
export function memory(store, topicId, now = Date.now()) {
  const list = mistakes(store, now).filter((e) => e.state !== 'safe').sort((a, b) => (b.topic === topicId) - (a.topic === topicId) || b.seen.length - a.seen.length || b.seen.at(-1) - a.seen.at(-1)).slice(0, 6);
  let out = ''; for (const e of list) { const line = `${e.title}: ${e.wrong || '?'} -> ${e.right || '?'}`; if (out.length + line.length < 1200) out += (out ? '\n' : '') + line; } return out;
}

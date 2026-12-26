/**
 * The study plan of this device: reads the progress of all subjects and the blocks per day, asks plan.js. Used by the start page and inside every subject.
 * Nothing about the plan is stored, only the time per day the owner chose, and what it was the day before.
 */
import { SUBJECTS } from './subjects.js';
import { plan } from './plan.js';

const KEY = 'lern_blocks', dayOf = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const MAX = 8;
export const readState = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const blocks = () => Math.min(MAX, Math.max(1, Math.round(Number(get(KEY))) || 4));
/** Blocks per day before today's change: what was missed yesterday is measured against that. */
function before() { const [day, n] = String(get(KEY + '_was') || '').split('|'); return day === dayOf() ? Number(n) || blocks() : blocks(); }
export function setBlocks(n) { try { if (String(get(KEY + '_was') || '').split('|')[0] !== dayOf()) localStorage.setItem(KEY + '_was', `${dayOf()}|${blocks()}`); localStorage.setItem(KEY, String(n)); } catch { /* private mode */ } }

/** Worked out again only when progress, time per day or the clock (five minutes) have moved on. */
let last = null;
export function planNow(now = Date.now()) {
  const raw = [Math.floor(now / 3e5), blocks(), before(), ...SUBJECTS.map((s) => get(s.key))]; if (last && raw.every((x, i) => x === last.raw[i])) return last.plan;
  const states = Object.fromEntries(SUBJECTS.map((s) => [s.id, readState(s.key)])); last = { raw, plan: { states, ...plan(SUBJECTS, states, blocks(), now, before()) } }; return last.plan;
}
